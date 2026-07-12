/** Generates a random one-time password to relay manually - never emailed. */
export function generateTempPassword(): string {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
	const bytes = crypto.getRandomValues(new Uint32Array(14));
	return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
