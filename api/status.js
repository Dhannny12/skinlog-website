export function GET() {
  const connected = Boolean(process.env.OPENAI_API_KEY);
  return Response.json({
    connected,
    model: connected ? (process.env.OPENAI_MODEL || 'gpt-6.2-sol') : null,
  });
}
