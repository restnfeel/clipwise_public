type EnvLike = Record<string, string | undefined>;

export type InstallReadiness = {
  googleReady: boolean;
  resendReady: boolean;
};

function isSet(env: EnvLike, name: string): boolean {
  return Boolean(env[name]?.trim());
}

/** 키 값은 돌려주지 않고, 준비됐는지만 알려 준다. */
export function readInstallReadiness(env: EnvLike = process.env): InstallReadiness {
  return {
    googleReady: isSet(env, "GOOGLE_CLIENT_ID") && isSet(env, "GOOGLE_CLIENT_SECRET"),
    resendReady: isSet(env, "RESEND_API_KEY") && isSet(env, "RESEND_FROM_EMAIL"),
  };
}
