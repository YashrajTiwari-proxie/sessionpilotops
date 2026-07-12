export interface VideoEmbed {
	kind: 'iframe' | 'video';
	src: string;
}

/** Turns a YouTube/Vimeo/direct video URL into something embeddable. */
export function toEmbeddable(url: string): VideoEmbed {
	try {
		const u = new URL(url);
		const host = u.hostname.replace('www.', '');

		if (host === 'youtube.com' || host === 'm.youtube.com') {
			const id = u.searchParams.get('v');
			if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
			const match = u.pathname.match(/\/(embed|shorts)\/([^/?]+)/);
			if (match) return { kind: 'iframe', src: `https://www.youtube.com/embed/${match[2]}` };
		}
		if (host === 'youtu.be') {
			const id = u.pathname.slice(1);
			if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
		}
		if (host === 'vimeo.com') {
			const id = u.pathname.split('/').filter(Boolean).pop();
			if (id) return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
		}
	} catch {
		// not a parseable URL - fall through to native video tag
	}
	return { kind: 'video', src: url };
}
