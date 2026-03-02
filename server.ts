import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import * as xlsx from 'xlsx';
import stringSimilarity from 'string-similarity';
import { spawn } from 'child_process';

import { QuizzlyAPI } from './quizzly';

const app = express();
const PORT = 3000;

app.use(express.json());

const VK_TOKEN = "vk1.a.OkHBjEmVfdzGdRadHhx3-ba9K24RzU2-KeuEOzmTnkLNeV9DY3QlM7BbX9yN1RPqz4Tjnl4bgNRLDRsTRd9KWOANbRNeb5-Rs8cFW8XK_iTXpjl_2WE_NX7YMi9Bo7cpwpuaDLjok9TKfT0BWH4mtUZxGKTnfRX2a7dAHLikRUA8Zgwi5mEI4nh4J11VgEqktqz_LPVMWp5zHQ_PnoxSmA";
const HEADERS = {
  "User-Agent": "KateMobileAndroid/56.1 lite (Android 9; SDK 28; arm64-v8a; samsung SM-G960F; ru)"
};

// Ensure Profile directory exists
const profileDir = path.join(process.cwd(), 'Profile');
if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
}

// Ensure Sravnenie directory exists
const sravnenieDir = path.join(process.cwd(), 'Sravnenie');
if (!fs.existsSync(sravnenieDir)) {
    fs.mkdirSync(sravnenieDir, { recursive: true });
}

// Ensure Music directory exists
const musicDir = path.join(process.cwd(), 'Music');
if (!fs.existsSync(musicDir)) {
    fs.mkdirSync(musicDir, { recursive: true });
}

// Ensure Snippet directory exists
const snippetDir = path.join(process.cwd(), 'snippet');
if (!fs.existsSync(snippetDir)) {
    fs.mkdirSync(snippetDir, { recursive: true });
}

// Ensure Finish directory exists
const finishDir = path.join(process.cwd(), 'finish');
if (!fs.existsSync(finishDir)) {
    fs.mkdirSync(finishDir, { recursive: true });
}

// Download font for PDFKit to support Cyrillic
const fontPath = path.join(process.cwd(), 'Roboto-Regular.ttf');
async function ensureFont() {
    if (!fs.existsSync(fontPath)) {
        console.log("Downloading Roboto font for PDF generation...");
        try {
            const resp = await fetch('https://github.com/googlefonts/roboto/raw/main/src/hinted/Roboto-Regular.ttf');
            const buffer = await resp.arrayBuffer();
            fs.writeFileSync(fontPath, Buffer.from(buffer));
            console.log("Font downloaded.");
        } catch (e) {
            console.error("Failed to download font", e);
        }
    }
}
ensureFont();

app.get('/api/analytics', (req, res) => {
    try {
        let totalProfiles = 0;
        let totalTracks = 0;
        const artistCounts: Record<string, number> = {};
        
        if (fs.existsSync(profileDir)) {
            const folders = fs.readdirSync(profileDir);
            for (const folder of folders) {
                const folderPath = path.join(profileDir, folder);
                if (fs.statSync(folderPath).isDirectory()) {
                    totalProfiles++;
                    const jsonPath = path.join(folderPath, 'data.json');
                    if (fs.existsSync(jsonPath)) {
                        const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
                        if (data.tracks && Array.isArray(data.tracks)) {
                            totalTracks += data.tracks.length;
                            data.tracks.forEach((t: any) => {
                                if (t.artist) {
                                    const artist = t.artist.trim();
                                    artistCounts[artist] = (artistCounts[artist] || 0) + 1;
                                }
                            });
                        }
                    }
                }
            }
        }

        const topArtists = Object.entries(artistCounts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        const totalHours = Math.round((totalTracks * 3.5) / 60); // Assuming 3.5 mins per track

        let gamesCreated = 0;
        const finishDir = path.join(process.cwd(), 'finish');
        if (fs.existsSync(finishDir)) {
            gamesCreated = fs.readdirSync(finishDir).filter(f => fs.statSync(path.join(finishDir, f)).isDirectory()).length;
        }

        let comparisonsCount = 0;
        if (fs.existsSync(sravnenieDir)) {
            comparisonsCount = fs.readdirSync(sravnenieDir).filter(f => f.endsWith('.json')).length;
        }

        res.json({
            totalProfiles,
            totalTracks,
            totalHours,
            topArtists,
            gamesCreated,
            comparisonsCount
        });
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/profiles', (req, res) => {
    try {
        const profiles = [];
        if (fs.existsSync(profileDir)) {
            const folders = fs.readdirSync(profileDir);
            for (const folder of folders) {
                const folderPath = path.join(profileDir, folder);
                if (fs.statSync(folderPath).isDirectory()) {
                    const jsonPath = path.join(folderPath, 'data.json');
                    if (fs.existsSync(jsonPath)) {
                        const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
                        profiles.push({
                            id: data.user.id,
                            firstName: data.user.first_name,
                            lastName: data.user.last_name,
                            trackCount: data.tracks.length,
                            folderName: folder,
                            photoUrl: data.user.photo_max_orig || ''
                        });
                    }
                }
            }
        }
        res.json(profiles);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/profiles/:folderName', (req, res) => {
    try {
        const { folderName } = req.params;
        const jsonPath = path.join(profileDir, folderName, 'data.json');
        if (fs.existsSync(jsonPath)) {
            const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
            res.json(data);
        } else {
            res.status(404).json({ error: 'Profile not found' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/profiles/:folderName/export/pdf', (req, res) => {
    try {
        const { folderName } = req.params;
        const pdfPath = path.join(profileDir, folderName, 'report.pdf');
        
        if (fs.existsSync(pdfPath)) {
            res.download(pdfPath, `${folderName}_tracks.pdf`);
        } else {
            res.status(404).json({ error: 'PDF not found' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/profiles/:folderName/export/excel', (req, res) => {
    try {
        const { folderName } = req.params;
        const jsonPath = path.join(profileDir, folderName, 'data.json');
        
        if (fs.existsSync(jsonPath)) {
            const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
            
            const wsData = data.tracks.map((t: any, i: number) => ({
                '№': i + 1,
                'Исполнитель': t.artist,
                'Название': t.title,
                'Длительность (сек)': t.duration
            }));
            
            const ws = xlsx.utils.json_to_sheet(wsData);
            const wb = xlsx.utils.book_new();
            xlsx.utils.book_append_sheet(wb, ws, "Треки");
            
            const excelBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
            
            res.setHeader('Content-Disposition', `attachment; filename="${folderName}_tracks.xlsx"`);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.send(excelBuffer);
        } else {
            res.status(404).json({ error: 'Profile not found' });
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/compare', (req, res) => {
    try {
        const { folderNames } = req.body;
        if (!folderNames || folderNames.length < 2) {
            return res.status(400).json({ error: 'At least 2 profiles required' });
        }

        const usersData: any[] = [];
        for (const folder of folderNames) {
            const jsonPath = path.join(profileDir, folder, 'data.json');
            if (fs.existsSync(jsonPath)) {
                const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
                usersData.push({
                    id: data.user.id,
                    name: `${data.user.first_name} ${data.user.last_name}`,
                    lastName: data.user.last_name,
                    tracks: data.tracks.filter((t: any) => t.url) // Only tracks with URL
                });
            }
        }

        const clusters: any[] = [];
        
        for (const user of usersData) {
            for (const track of user.tracks) {
                const trackName = `${track.artist} - ${track.title}`.toLowerCase();
                
                let bestCluster = null;
                let bestScore = 0;
                
                for (const cluster of clusters) {
                    if (cluster.userIds.has(user.id)) continue;
                    
                    const score = stringSimilarity.compareTwoStrings(trackName, cluster.reprName);
                    if (score > bestScore) {
                        bestScore = score;
                        bestCluster = cluster;
                    }
                }
                
                if (bestCluster && bestScore >= 0.6) {
                    bestCluster.tracks.push({ ...track, userId: user.id, userName: user.name });
                    bestCluster.userIds.add(user.id);
                    bestCluster.minScore = Math.min(bestCluster.minScore, bestScore);
                } else {
                    clusters.push({
                        reprName: trackName,
                        originalName: `${track.artist} - ${track.title}`,
                        tracks: [{ ...track, userId: user.id, userName: user.name }],
                        userIds: new Set([user.id]),
                        minScore: 1.0
                    });
                }
            }
        }

        const validClusters = clusters
            .filter(c => c.userIds.size >= 2)
            .map(c => ({
                name: c.originalName,
                matchPercentage: Math.round(c.minScore * 100),
                usersCount: c.userIds.size,
                userNames: Array.from(c.userIds).map(id => usersData.find(u => u.id === id)?.name).join(', '),
                tracks: c.tracks
            }))
            .sort((a, b) => {
                if (b.usersCount !== a.usersCount) return b.usersCount - a.usersCount;
                return b.matchPercentage - a.matchPercentage;
            });

        res.json({
            users: usersData.map(u => ({ id: u.id, name: u.name, lastName: u.lastName })),
            clusters: validClusters
        });
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/compare/save', (req, res) => {
    try {
        const { users, tracks } = req.body;
        
        const fileName = users.map((u: any) => u.lastName).join('_');
        const timestamp = Date.now();
        const baseFileName = `${fileName}_${timestamp}`;
        
        // Save JSON
        const jsonPath = path.join(sravnenieDir, `${baseFileName}.json`);
        fs.writeFileSync(jsonPath, JSON.stringify({ users, tracks }, null, 2));
        
        // Save PDF
        const pdfPath = path.join(sravnenieDir, `${baseFileName}.pdf`);
        const doc = new PDFDocument();
        doc.pipe(fs.createWriteStream(pdfPath));
        
        if (fs.existsSync(fontPath)) {
            doc.font(fontPath);
        }

        doc.fontSize(20).text(`Сравнение плейлистов`, { align: 'center' });
        doc.fontSize(14).text(`Пользователи: ${users.map((u: any) => u.name).join(', ')}`, { align: 'center' });
        doc.text(`Количество совпадений: ${tracks.length}`, { align: 'center' });
        doc.moveDown();

        tracks.forEach((t: any, i: number) => {
            doc.fontSize(10).text(`${i + 1}. ${t.name}`);
        });

        doc.end();

        res.json({ success: true, fileName: baseFileName });
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/comparisons', (req, res) => {
    try {
        const comparisons = [];
        if (fs.existsSync(sravnenieDir)) {
            const files = fs.readdirSync(sravnenieDir).filter(f => f.endsWith('.json'));
            for (const file of files) {
                const data = JSON.parse(fs.readFileSync(path.join(sravnenieDir, file), 'utf-8'));
                comparisons.push({
                    fileName: file.replace('.json', ''),
                    users: data.users,
                    trackCount: data.tracks.length,
                    date: fs.statSync(path.join(sravnenieDir, file)).mtime
                });
            }
        }
        res.json(comparisons.sort((a, b) => b.date.getTime() - a.date.getTime()));
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/comparisons/:fileName/pdf', (req, res) => {
    try {
        const { fileName } = req.params;
        const pdfPath = path.join(sravnenieDir, `${fileName}.pdf`);
        if (fs.existsSync(pdfPath)) {
            res.download(pdfPath, `${fileName}.pdf`);
        } else {
            res.status(404).json({ error: 'PDF not found' });
        }
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/audio/download/:fileName', async (req, res) => {
    const { fileName } = req.params;
    const jsonPath = path.join(sravnenieDir, `${fileName}.json`);
    
    if (!fs.existsSync(jsonPath)) {
        return res.status(404).json({ error: 'Comparison not found' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
        const data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
        const tracks = data.tracks || [];
        
        const targetDir = path.join(musicDir, fileName);
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        let downloaded = 0;
        const total = tracks.length;

        res.write(`data: ${JSON.stringify({ type: 'start', total })}\n\n`);

        for (const track of tracks) {
            if (!track.url) {
                downloaded++;
                continue;
            }
            
            try {
                const safeName = track.name.replace(/[/\\?%*:|"<>]/g, '-');
                const filePath = path.join(targetDir, `${safeName}.mp3`);
                
                if (!fs.existsSync(filePath)) {
                    const response = await fetch(track.url);
                    const buffer = await response.arrayBuffer();
                    fs.writeFileSync(filePath, Buffer.from(buffer));
                }
            } catch (err) {
                console.error(`Failed to download ${track.name}`, err);
            }
            
            downloaded++;
            res.write(`data: ${JSON.stringify({ type: 'progress', downloaded, total, current: track.name })}\n\n`);
        }

        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
    } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: e.message })}\n\n`);
        res.end();
    }
});

app.get('/api/music/folders', (req, res) => {
    try {
        const folders = [];
        if (fs.existsSync(musicDir)) {
            const items = fs.readdirSync(musicDir);
            for (const item of items) {
                const itemPath = path.join(musicDir, item);
                if (fs.statSync(itemPath).isDirectory()) {
                    folders.push(item);
                }
            }
        }
        res.json(folders);
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/music/folders/:folderName', (req, res) => {
    try {
        const { folderName } = req.params;
        const targetDir = path.join(musicDir, folderName);
        const tracks = [];
        
        if (fs.existsSync(targetDir)) {
            const files = fs.readdirSync(targetDir);
            for (const file of files) {
                if (file.endsWith('.mp3')) {
                    tracks.push(file);
                }
            }
        }
        res.json(tracks);
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/music/play/:folderName/:fileName', (req, res) => {
    try {
        const { folderName, fileName } = req.params;
        const filePath = path.join(musicDir, folderName, fileName);
        
        if (fs.existsSync(filePath)) {
            res.sendFile(filePath);
        } else {
            res.status(404).json({ error: 'File not found' });
        }
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/music/delete', (req, res) => {
    try {
        const { folderName, filesToDelete } = req.body;
        if (!folderName || !Array.isArray(filesToDelete)) {
            return res.status(400).json({ error: 'Invalid request' });
        }

        const targetDir = path.join(musicDir, folderName);
        if (!fs.existsSync(targetDir)) {
            return res.status(404).json({ error: 'Folder not found' });
        }

        let deletedCount = 0;
        for (const file of filesToDelete) {
            const filePath = path.join(targetDir, file);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                deletedCount++;
            }
        }

        res.json({ success: true, deletedCount });
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/snippets/folders', (req, res) => {
    try {
        const folders = [];
        if (fs.existsSync(snippetDir)) {
            const items = fs.readdirSync(snippetDir);
            for (const item of items) {
                const itemPath = path.join(snippetDir, item);
                if (fs.statSync(itemPath).isDirectory()) {
                    folders.push(item);
                }
            }
        }
        res.json(folders);
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/snippets/folders/:folderName', (req, res) => {
    try {
        const { folderName } = req.params;
        const targetDir = path.join(snippetDir, folderName);
        const tracks = [];
        
        if (fs.existsSync(targetDir)) {
            const files = fs.readdirSync(targetDir);
            for (const file of files) {
                if (file.endsWith('.mp3') || file.endsWith('.wav')) {
                    tracks.push(file);
                }
            }
        }
        res.json(tracks);
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/snippets/play/:folderName/:fileName', (req, res) => {
    try {
        const { folderName, fileName } = req.params;
        const filePath = path.join(snippetDir, folderName, fileName);
        
        if (fs.existsSync(filePath)) {
            res.sendFile(filePath);
        } else {
            res.status(404).json({ error: 'File not found' });
        }
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/snippets/create/:folderName', async (req, res) => {
    const { folderName } = req.params;
    const sourceDir = path.join(musicDir, folderName);
    const targetDir = path.join(snippetDir, folderName);
    
    if (!fs.existsSync(sourceDir)) {
        return res.status(404).json({ error: 'Music folder not found' });
    }

    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
        const files = fs.readdirSync(sourceDir).filter(f => f.endsWith('.mp3'));
        const total = files.length;
        let processed = 0;

        res.write(`data: ${JSON.stringify({ type: 'start', total })}\n\n`);

        for (const file of files) {
            const inputPath = path.join(sourceDir, file);
            const outputPath = path.join(targetDir, file); // Save as mp3 or wav depending on soundfile support, soundfile writes wav by default if not specified, but let's keep the name .mp3 or change to .wav
            // Actually, librosa/soundfile writes .wav if we don't specify format, but if we use .mp3 extension, soundfile might fail if it doesn't have mp3 encoder. Let's save as .wav
            const outputWavPath = path.join(targetDir, file.replace('.mp3', '.wav'));

            if (!fs.existsSync(outputWavPath)) {
                try {
                    await new Promise((resolve, reject) => {
                        const runPython = (cmd: string) => {
                            const pythonProcess = spawn(cmd, ['snippet_maker.py', inputPath, outputWavPath]);
                            
                            let errorOutput = '';
                            let hasError = false;

                            pythonProcess.stderr.on('data', (data) => {
                                errorOutput += data.toString();
                            });

                            pythonProcess.on('close', (code) => {
                                if (hasError) return;
                                if (code === 0) {
                                    resolve(true);
                                } else {
                                    reject(new Error(`Python script exited with code ${code}. Error: ${errorOutput}`));
                                }
                            });
                            
                            pythonProcess.on('error', (err: any) => {
                                hasError = true;
                                if (err.code === 'ENOENT' && cmd === 'python3') {
                                    // Try 'python' if 'python3' is not found
                                    runPython('python');
                                } else {
                                    reject(new Error(`Failed to start python: ${err.message}`));
                                }
                            });
                        };
                        
                        runPython('python3');
                    });
                } catch (err: any) {
                    console.error(`Failed to create snippet for ${file}:`, err.message);
                    res.write(`data: ${JSON.stringify({ type: 'error_track', current: file, message: err.message })}\n\n`);
                }
            }
            
            processed++;
            res.write(`data: ${JSON.stringify({ type: 'progress', processed, total, current: file })}\n\n`);
        }

        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
    } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: e.message })}\n\n`);
        res.end();
    }
});

app.get('/api/install-deps', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const pipProcess = spawn('python3', ['-m', 'pip', 'install', 'numpy', 'librosa', 'scipy', 'soundfile', 'demucs']);
    
    pipProcess.stdout.on('data', (data) => {
        res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`);
    });

    pipProcess.stderr.on('data', (data) => {
        res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`);
    });

    pipProcess.on('close', (code) => {
        if (code === 0) {
            res.write(`data: ${JSON.stringify({ type: 'log', message: 'Python зависимости установлены. Проверка FFmpeg...' })}\n\n`);
            
            const ffmpegCheck = spawn('ffmpeg', ['-version']);
            ffmpegCheck.on('error', () => {
                res.write(`data: ${JSON.stringify({ type: 'log', message: 'FFmpeg не найден. Попытка установки...' })}\n\n`);
                const aptProcess = spawn('sudo', ['apt-get', 'install', '-y', 'ffmpeg']);
                aptProcess.stdout.on('data', (data) => res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`));
                aptProcess.stderr.on('data', (data) => res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`));
                aptProcess.on('close', (aptCode) => {
                    if (aptCode === 0) {
                        res.write(`data: ${JSON.stringify({ type: 'log', message: 'FFmpeg успешно установлен.' })}\n\n`);
                    } else {
                        res.write(`data: ${JSON.stringify({ type: 'log', message: 'Не удалось установить FFmpeg автоматически. Пожалуйста, установите его вручную.' })}\n\n`);
                    }
                    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
                    res.end();
                });
            });
            ffmpegCheck.on('close', (ffmpegCode) => {
                if (ffmpegCode === 0) {
                    res.write(`data: ${JSON.stringify({ type: 'log', message: 'FFmpeg уже установлен.' })}\n\n`);
                    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
                    res.end();
                }
            });
        } else {
            res.write(`data: ${JSON.stringify({ type: 'error', message: `pip exited with code ${code}` })}\n\n`);
            res.end();
        }
    });
    
    pipProcess.on('error', (err: any) => {
        if (err.code === 'ENOENT') {
            const pipFallback = spawn('python', ['-m', 'pip', 'install', 'numpy', 'librosa', 'scipy', 'soundfile', 'demucs']);
            pipFallback.stdout.on('data', (data) => res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`));
            pipFallback.stderr.on('data', (data) => res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`));
            pipFallback.on('close', (code) => {
                if (code === 0) {
                    res.write(`data: ${JSON.stringify({ type: 'log', message: 'Python зависимости установлены. Проверка FFmpeg...' })}\n\n`);
                    const ffmpegCheck = spawn('ffmpeg', ['-version']);
                    ffmpegCheck.on('error', () => {
                        res.write(`data: ${JSON.stringify({ type: 'log', message: 'FFmpeg не найден. Попытка установки...' })}\n\n`);
                        const aptProcess = spawn('sudo', ['apt-get', 'install', '-y', 'ffmpeg']);
                        aptProcess.stdout.on('data', (data) => res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`));
                        aptProcess.stderr.on('data', (data) => res.write(`data: ${JSON.stringify({ type: 'log', message: data.toString() })}\n\n`));
                        aptProcess.on('close', (aptCode) => {
                            if (aptCode === 0) {
                                res.write(`data: ${JSON.stringify({ type: 'log', message: 'FFmpeg успешно установлен.' })}\n\n`);
                            } else {
                                res.write(`data: ${JSON.stringify({ type: 'log', message: 'Не удалось установить FFmpeg автоматически. Пожалуйста, установите его вручную.' })}\n\n`);
                            }
                            res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
                            res.end();
                        });
                    });
                    ffmpegCheck.on('close', (ffmpegCode) => {
                        if (ffmpegCode === 0) {
                            res.write(`data: ${JSON.stringify({ type: 'log', message: 'FFmpeg уже установлен.' })}\n\n`);
                            res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
                            res.end();
                        }
                    });
                } else {
                    res.write(`data: ${JSON.stringify({ type: 'error', message: `pip exited with code ${code}` })}\n\n`);
                    res.end();
                }
            });
            pipFallback.on('error', (e) => {
                res.write(`data: ${JSON.stringify({ type: 'error', message: e.message })}\n\n`);
                res.end();
            });
        } else {
            res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
            res.end();
        }
    });
});

app.get('/api/make-minus', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
        const { folder } = req.query;
        if (!folder || typeof folder !== 'string') {
            res.write(`data: ${JSON.stringify({ type: 'error', message: 'Folder is required' })}\n\n`);
            return res.end();
        }

        const sourceDir = path.join(snippetDir, folder);
        if (!fs.existsSync(sourceDir)) {
            res.write(`data: ${JSON.stringify({ type: 'error', message: 'Source folder not found' })}\n\n`);
            return res.end();
        }

        const targetDir = path.join(finishDir, folder);
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        const runPython = (cmd: string) => {
            const pythonProcess = spawn(cmd, ['minus_maker.py', sourceDir, targetDir]);
            
            let hasError = false;

            pythonProcess.stdout.on('data', (data) => {
                const lines = data.toString().split('\n');
                for (const line of lines) {
                    if (line.trim()) {
                        try {
                            // Only forward valid JSON from python script
                            JSON.parse(line);
                            res.write(`data: ${line}\n\n`);
                        } catch (e) {
                            // Ignore non-JSON stdout
                            console.log('Python stdout:', line);
                        }
                    }
                }
            });

            pythonProcess.stderr.on('data', (data) => {
                console.error('Python stderr:', data.toString());
            });

            pythonProcess.on('close', (code) => {
                if (hasError) return;
                if (code === 0) {
                    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
                } else {
                    res.write(`data: ${JSON.stringify({ type: 'error', message: `Python script exited with code ${code}` })}\n\n`);
                }
                res.end();
            });
            
            pythonProcess.on('error', (err: any) => {
                hasError = true;
                if (err.code === 'ENOENT' && cmd === 'python3') {
                    runPython('python');
                } else {
                    res.write(`data: ${JSON.stringify({ type: 'error', message: `Failed to start python: ${err.message}` })}\n\n`);
                    res.end();
                }
            });
        };
        
        runPython('python3');

    } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: e.message })}\n\n`);
        res.end();
    }
});

app.get('/api/finish-folders', (req, res) => {
    try {
        if (fs.existsSync(finishDir)) {
            const folders = fs.readdirSync(finishDir).filter(f => fs.statSync(path.join(finishDir, f)).isDirectory());
            res.json(folders);
        } else {
            res.json([]);
        }
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/finish/:folder', (req, res) => {
    try {
        const { folder } = req.params;
        const targetDir = path.join(finishDir, folder);
        if (fs.existsSync(targetDir)) {
            const files = fs.readdirSync(targetDir).filter(f => f.endsWith('.wav') || f.endsWith('.mp3'));
            res.json(files);
        } else {
            res.status(404).json({ error: 'Folder not found' });
        }
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/quizzly-upload', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const { folder, gameUrl, questionText } = req.query;

    if (!folder || !gameUrl) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Folder and gameUrl are required' })}\n\n`);
        return res.end();
    }

    const targetDir = path.join(finishDir, folder as string);
    if (!fs.existsSync(targetDir)) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Folder not found' })}\n\n`);
        return res.end();
    }

    const extractGameKey = (url: string) => {
        const parts = url.replace(/\/$/, '').split('/');
        return parts[parts.length - 1];
    };

    const gameKey = extractGameKey(gameUrl as string);
    if (!gameKey) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Invalid game URL' })}\n\n`);
        return res.end();
    }

    const sendLog = (msg: string) => {
        res.write(`data: ${JSON.stringify({ type: 'log', message: msg })}\n\n`);
    };

    const sendProgress = (processed: number, total: number) => {
        res.write(`data: ${JSON.stringify({ type: 'progress', processed, total })}\n\n`);
    };

    try {
        sendLog("Вход в Quizzly...");
        const api = new QuizzlyAPI("m51pro@vk.com", "0087BF70ac2f");
        await api.login();
        sendLog(`Успешно: uid=${api.uid}`);

        sendLog("Создаём раунд 'Своя игра'...");
        const tourKey = await api.createJeopardyTour(gameKey, "Своя игра");
        sendLog(`Раунд создан: ${tourKey}`);

        let categoryIndex = 1;
        let catTitle = `Категория ${categoryIndex}`;
        let catKey = await api.addCategory(tourKey, catTitle);
        sendLog(`Категория создана: ${catTitle} (${catKey})`);

        let currentCount = await api.getCategoryQuestionCount(tourKey, catKey);
        sendLog(`В текущей категории уже ${currentCount} вопросов.`);

        const files = fs.readdirSync(targetDir)
            .filter(f => f.endsWith('.wav') || f.endsWith('.mp3'))
            .sort();

        if (files.length === 0) {
            sendLog("В папке нет файлов.");
            res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
            return res.end();
        }

        let i = 0;
        let qcountTotal = 0;
        const totalPairs = Math.floor(files.length / 2);

        while (i + 1 < files.length) {
            if (currentCount >= 10) {
                categoryIndex += 1;
                catTitle = `Категория ${categoryIndex}`;
                catKey = await api.addCategory(tourKey, catTitle);
                sendLog(`Создана новая категория: ${catTitle} (${catKey})`);
                currentCount = 0;
            }

            const qFile = path.join(targetDir, files[i]);
            const aFile = path.join(targetDir, files[i + 1]);
            
            // Extract answer name and remove leading digits and underscores (e.g. "002_")
            let answerName = path.parse(aFile).name;
            // Remove first 3 characters (e.g., "001") and any leading spaces or underscores
            answerName = answerName.substring(3).replace(/^[\s_]+/, '');

            sendLog(`Добавляем вопрос в ${catTitle} #${currentCount + 1}: ${path.basename(qFile)} / ${path.basename(aFile)}`);
            
            try {
                await api.addJeopardyQuestion(
                    tourKey,
                    catKey,
                    currentCount,
                    (questionText as string) || "Что сейчас играет?",
                    answerName,
                    qFile,
                    aFile,
                    (qcountTotal + 1) * 100
                );
                sendLog(`OK: добавлен вопрос в ${catTitle} #${currentCount + 1}.`);
                currentCount += 1;
                qcountTotal += 1;
                sendProgress(qcountTotal, totalPairs);
            } catch (e: any) {
                sendLog(`Ошибка при добавлении вопроса: ${e.message}`);
            }

            i += 2;
        }

        if (i < files.length) {
            sendLog(`Остался непарный файл: ${files[files.length - 1]} (не добавлен)`);
        }

        sendLog("Готово.");
        sendLog(`Откройте игру: https://app.quizzly.ru/my/games/${gameKey}`);
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
    } catch (e: any) {
        sendLog(`Ошибка: ${e.message}`);
        res.write(`data: ${JSON.stringify({ type: 'error', message: e.message })}\n\n`);
        res.end();
    }
});

app.use('/finish', express.static(finishDir));

app.post('/api/vk/fetch', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    const cleanUrl = url.trim().replace(" ", "");
    const screenName = cleanUrl.split('/').pop().split('?')[0] || '22782261';

    try {
        // 1. Get user info
        const userResp = await fetch(`https://api.vk.com/method/users.get?user_ids=${screenName}&fields=photo_max_orig&access_token=${VK_TOKEN}&v=5.199`, { headers: HEADERS });
        const userData = await userResp.json();
        
        if (!userData.response || userData.response.length === 0) {
            return res.status(400).json({ error: 'User not found' });
        }
        const user = userData.response[0];

        // 2. Fetch audio
        let allTracks = [];
        let offset = 0;
        const count = 1000;
        
        while (true) {
            const audioResp = await fetch(`https://api.vk.com/method/audio.get?owner_id=${user.id}&count=${count}&offset=${offset}&access_token=${VK_TOKEN}&v=5.199`, { headers: HEADERS });
            const audioData = await audioResp.json();

            if (audioData.error) {
                console.error("VK API Error:", audioData.error);
                break;
            }

            const items = audioData.response?.items || [];
            if (items.length === 0) break;

            for (const item of items) {
                allTracks.push({
                    artist: item.artist,
                    title: item.title,
                    duration: item.duration,
                    url: item.url
                });
            }

            if (allTracks.length >= (audioData.response?.count || 0)) break;
            offset += count;
        }

        // 3. Remove duplicates
        const uniqueTracks = [];
        const seen = new Set();
        for (const track of allTracks) {
            const key = `${track.artist} - ${track.title}`;
            if (!seen.has(key)) {
                seen.add(key);
                uniqueTracks.push(track);
            }
        }

        // 4. Save to file system
        const folderName = `${user.last_name}${user.id}`;
        const userDir = path.join(profileDir, folderName);
        if (!fs.existsSync(userDir)) {
            fs.mkdirSync(userDir, { recursive: true });
        }

        // Save JSON
        const jsonData = { user, tracks: uniqueTracks };
        fs.writeFileSync(path.join(userDir, 'data.json'), JSON.stringify(jsonData, null, 2));

        // Save Avatar
        if (user.photo_max_orig) {
            try {
                const photoResp = await fetch(user.photo_max_orig);
                const buffer = await photoResp.arrayBuffer();
                fs.writeFileSync(path.join(userDir, 'avatar.jpg'), Buffer.from(buffer));
            } catch (e) {
                console.error("Failed to save avatar", e);
            }
        }

        // Save PDF
        const doc = new PDFDocument();
        doc.pipe(fs.createWriteStream(path.join(userDir, 'report.pdf')));
        
        if (fs.existsSync(fontPath)) {
            doc.font(fontPath);
        }

        doc.fontSize(20).text(`${user.first_name} ${user.last_name}`, { align: 'center' });
        doc.fontSize(14).text(`VK ID: ${user.id}`, { align: 'center' });
        doc.text(`Количество треков: ${uniqueTracks.length}`, { align: 'center' });
        doc.moveDown();

        uniqueTracks.forEach((t, i) => {
            doc.fontSize(10).text(`${i + 1}. ${t.artist} - ${t.title}`);
        });

        doc.end();

        res.json({ 
            success: true, 
            profile: {
                id: user.id,
                firstName: user.first_name,
                lastName: user.last_name,
                trackCount: uniqueTracks.length,
                folderName: folderName,
                photoUrl: user.photo_max_orig || ''
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
});

async function startServer() {
    if (process.env.NODE_ENV !== "production") {
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: "spa",
        });
        app.use(vite.middlewares);
    } else {
        app.use(express.static('dist'));
    }

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

startServer();
