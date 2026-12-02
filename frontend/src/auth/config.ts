/** How the browser signs in, from GET /api/auth/config. */
export type AuthConfig =
  | { mode: "supabase"; supabase_url: string; publishable_key: string }
  | {
      mode: "test";
      users: { email: string; name: string | null }[];
      password: string;
    };

export async function loadAuthConfig(): Promise<AuthConfig> {
  const response = await fetch("/api/auth/config");
  if (!response.ok) throw new Error(`Auth config failed (${response.status})`);
  return (await response.json()) as AuthConfig;
}
