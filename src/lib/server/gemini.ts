import { GoogleGenAI } from '@google/genai';
import { GEMINI_API_KEY } from '$env/static/private';

const MODEL = 'gemini-2.5-flash';

export async function generateAiSummary(prompt: string): Promise<string> {
	if (!GEMINI_API_KEY) {
		throw new Error('GEMINI_API_KEY is not set. Add it to your .env file to enable the AI summary widget.');
	}

	const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
	const response = await ai.models.generateContent({
		model: MODEL,
		contents: prompt
	});

	const text = response.text;
	if (!text) {
		throw new Error('Gemini returned an empty response.');
	}
	return text;
}
