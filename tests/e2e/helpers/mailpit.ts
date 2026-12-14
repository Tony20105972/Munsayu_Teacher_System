const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type MailpitMessage = {
  ID: string;
  To: { Address: string }[];
};

async function findLatestMessageId(toAddress: string): Promise<string> {
  const deadline = Date.now() + 10_000;

  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=50`);
    const body = (await res.json()) as { messages: MailpitMessage[] };
    const match = body.messages.find((message) =>
      message.To.some((to) => to.Address === toAddress),
    );
    if (match) return match.ID;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  throw new Error(`Mailpit에서 ${toAddress} 앞 메일을 찾지 못했습니다.`);
}

export async function getLatestVerifyLink(toAddress: string): Promise<string> {
  const id = await findLatestMessageId(toAddress);
  const res = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`);
  const body = (await res.json()) as { Text: string; HTML: string };
  const source = body.Text || body.HTML;
  const match = source.match(/https?:\/\/[^\s"<]*\/auth\/v1\/verify[^\s"<]*/);
  if (!match) {
    throw new Error("메일 본문에서 verify 링크를 찾지 못했습니다.");
  }
  return match[0];
}
