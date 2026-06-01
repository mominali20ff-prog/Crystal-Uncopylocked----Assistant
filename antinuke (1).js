export const name = 'ready';
export const once = true;
export function execute(client) {
  console.log(`[ready] logged in as ${client.user.tag}`);
  client.user.setActivity('/help — all-in-one', { type: 0 });
}
