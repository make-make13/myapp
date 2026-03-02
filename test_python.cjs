const { spawn } = require('child_process');
const pythonProcess = spawn('python3', ['-c', 'import librosa']);
let errorOutput = '';
pythonProcess.stderr.on('data', (data) => {
    errorOutput += data.toString();
});
pythonProcess.on('close', (code) => {
    console.log(`Python exited with code ${code}. Error: ${errorOutput}`);
});
