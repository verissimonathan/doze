type Publication = {
  userId: string;
  account: string;
  instagramId: string;
  image: string;
  caption: string;
};
type Connection = {
  id: string;
  user_id: string;
  status: string;
  toolkit: { slug: string };
  is_disabled?: boolean;
};

export async function publish(input: Publication): Promise<string> {
  const key = process.env.COMPOSIO_API_KEY;
  const { userId, account, instagramId, image, caption } = input;
  if (
    !key ||
    !userId ||
    !account ||
    !/^\d+$/.test(instagramId) ||
    !caption.trim() ||
    !URL.canParse(image) ||
    new URL(image).protocol !== "https:" ||
    new URL(image).username ||
    new URL(image).password
  )
    throw Error("Verifique a configuração, a legenda e a URL HTTPS da imagem.");

  async function api(path: string, body?: object) {
    const response = await fetch(
      "https://backend.composio.dev/api/v3/" + path,
      {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(90000),
        headers: { "x-api-key": key!, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    if (!response.ok)
      throw Error("Falha no Composio. Confira o Instagram antes de repetir.");
    return response.json();
  }

  const query = new URLSearchParams({
    connected_account_ids: account,
    user_ids: userId,
    toolkit_slugs: "instagram",
    statuses: "ACTIVE",
  });
  const connections = await api("connected_accounts?" + query);
  if (
    !connections.items?.some(
      (c: Connection) =>
        c.id === account &&
        c.user_id === userId &&
        c.status === "ACTIVE" &&
        !c.is_disabled &&
        c.toolkit?.slug === "instagram",
    )
  )
    throw Error("Conta Instagram indisponível para este usuário.");

  async function execute(tool: string, fields: Record<string, string>) {
    const result = await api("tools/execute/" + tool, {
      connected_account_id: account,
      user_id: userId,
      version: "20261211_00",
      arguments: { ig_user_id: instagramId, ...fields },
    });
    if (
      result.successful !== true ||
      typeof result.data?.id !== "string" ||
      !result.data.id
    )
      throw Error(
        "Publicação não confirmada. Confira o Instagram antes de repetir.",
      );
    return result.data.id as string;
  }
  const creation_id = await execute("INSTAGRAM_POST_IG_USER_MEDIA", {
    image_url: image,
    caption,
  });
  return execute("INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH", { creation_id });
}
