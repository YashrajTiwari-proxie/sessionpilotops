// Lets the conversation thread page tell the shared app-shell header (which
// lives in a layout above it) what to display as the title, since the
// shell doesn't otherwise know which conversation is open or its name.
let threadTitle = $state<string | null>(null);

export const chatUi = {
	get threadTitle() {
		return threadTitle;
	},
	setThreadTitle(title: string | null) {
		threadTitle = title;
	}
};
