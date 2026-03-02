import fs from 'fs';
import path from 'path';
import mime from 'mime-types';
import FormData from 'form-data';
import fetch from 'node-fetch';

const FIREBASE_API_KEY = "AIzaSyBNLaSCoNDpRoQNGHJgAhkRemQpnIawAak";
const FIREBASE_DB_URL = "https://quizzly-90666.firebaseio.com";
const QUIZZLY_BASE = "https://app.quizzly.ru";

export class QuizzlyAPI {
    email: string;
    password: string;
    token: string | null = null;
    uid: string | null = null;

    constructor(email: string, password: string) {
        this.email = email;
        this.password = password;
    }

    async login() {
        const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`;
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: this.email,
                password: this.password,
                returnSecureToken: true
            })
        });
        if (!res.ok) throw new Error(`Auth failed: ${await res.text()}`);
        const data = await res.json();
        this.token = data.idToken;
        this.uid = data.localId;
        return this.uid;
    }

    async _dbPost(pathStr: string, data: any) {
        const res = await fetch(`${FIREBASE_DB_URL}/${pathStr}.json?auth=${this.token}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(`DB POST failed: ${await res.text()}`);
        return (await res.json()).name;
    }

    async _dbPut(pathStr: string, data: any) {
        const res = await fetch(`${FIREBASE_DB_URL}/${pathStr}.json?auth=${this.token}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(`DB PUT failed: ${await res.text()}`);
        return await res.json();
    }

    async _dbPatch(pathStr: string, data: any) {
        const res = await fetch(`${FIREBASE_DB_URL}/${pathStr}.json?auth=${this.token}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(`DB PATCH failed: ${await res.text()}`);
        return await res.json();
    }

    async _dbGet(pathStr: string) {
        const res = await fetch(`${FIREBASE_DB_URL}/${pathStr}.json?auth=${this.token}`);
        if (!res.ok) throw new Error(`DB GET failed: ${await res.text()}`);
        return await res.json();
    }

    async uploadFile(filePath: string) {
        const ext = path.extname(filePath).replace('.', '');
        const mimeType = mime.lookup(filePath) || "application/octet-stream";
        const fileName = `${Date.now()}.${ext}`;

        const res = await fetch(`${QUIZZLY_BASE}/api/files/upload-url?file=${fileName}&fileType=${mimeType}`);
        if (!res.ok) throw new Error(`Get upload URL failed: ${await res.text()}`);
        const uploadInfo = await res.json();

        const uploadUrl = uploadInfo.uploadUrl;
        const fileUrl = uploadInfo.fileUrl;
        const fields = uploadInfo.fields || {};

        const form = new FormData();
        for (const [k, v] of Object.entries(fields)) {
            form.append(k, v as string);
        }
        form.append('file', fs.createReadStream(filePath), { contentType: mimeType, filename: path.basename(filePath) });

        const res2 = await fetch(uploadUrl, {
            method: 'POST',
            body: form
        });
        if (![200, 201, 204].includes(res2.status)) {
            throw new Error(`File upload failed: ${res2.status} ${await res2.text()}`);
        }

        return fileUrl;
    }

    async _createMedia(mediaType: string, filePath: string) {
        const mediaKey = await this._dbPost("media", { type: mediaType, uid: this.uid });
        const fileUrl = await this.uploadFile(filePath);
        await this._dbPatch(`media/${mediaKey}`, { url: fileUrl });
        return { mediaKey, fileUrl };
    }

    async addJeopardyQuestion(tourKey: string, categoryKey: string, order: number, text: string, answer: string, questionFile: string, answerFile: string, score: number) {
        const questionData: any = {
            type: "jeopardy",
            uid: this.uid,
            text: text,
            answer: [answer],
            score: score
        };

        const mediaKeys: any = {};
        if (questionFile) {
            const ext = path.extname(questionFile).toLowerCase();
            const mediaType = [".mp3", ".wav", ".ogg", ".m4a", ".flac"].includes(ext) ? "audio" : "image";
            const { mediaKey } = await this._createMedia(mediaType, questionFile);
            mediaKeys.question = { [mediaKey]: true };
        }

        if (answerFile) {
            const ext = path.extname(answerFile).toLowerCase();
            const mediaType = [".mp3", ".wav", ".ogg", ".m4a", ".flac"].includes(ext) ? "audio" : "image";
            const { mediaKey } = await this._createMedia(mediaType, answerFile);
            mediaKeys.answer = { [mediaKey]: true };
        }

        if (Object.keys(mediaKeys).length > 0) {
            questionData.mediaKeys = mediaKeys;
        }

        const qKey = await this._dbPost("questions", questionData);
        await this._dbPut(`tours/${tourKey}/categories/${categoryKey}/questions/${qKey}`, { order: order });
        return qKey;
    }

    async createJeopardyTour(gameKey: string, title: string = "Своя игра", scoreBase: number = 100, timer: number = 30, order: number = 0) {
        const tourKey = await this._dbPost("tours", {
            gameKey: gameKey,
            title: title,
            type: "jeopardy",
            uid: this.uid,
            settings: {
                scoreBase: scoreBase,
                answerMode: "verbal",
                timer: timer
            }
        });
        await this._dbPut(`games/${gameKey}/tours/${tourKey}`, { title: title, type: "jeopardy", order: order });
        return tourKey;
    }

    async addCategory(tourKey: string, title: string = "Категория 1", order: number = 0) {
        return await this._dbPost(`tours/${tourKey}/categories`, { title: title, order: order });
    }

    async getCategoryQuestionCount(tourKey: string, categoryKey: string) {
        const data = await this._dbGet(`tours/${tourKey}/categories/${categoryKey}/questions`);
        if (!data) return 0;
        return Object.keys(data).length;
    }
}
