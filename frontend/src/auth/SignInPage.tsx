import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field, formStyles, invalid } from "../components/Form";
import { Icon } from "../components/Icon";
import type { SignInFailure } from "./backends";
import type { AuthConfig } from "./config";
import { useAuth } from "./session";
import styles from "./SignInPage.module.css";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email"),
  password: z.string().min(1, "Enter your password"),
});
type Values = z.infer<typeof schema>;

const FAILURES: Record<SignInFailure, string> = {
  mismatch: "That email and password don't match.",
  unreachable:
    "Couldn't reach the sign-in service. Check your connection and try again.",
};

/** The made-up users the test sign-in accepts, so testers know what to type. */
function TestUsers({ config }: { config: AuthConfig & { mode: "test" } }) {
  return (
    <section className={styles.testUsers} aria-label="Test sign-in">
      <p className={styles.testTitle}>Test sign-in</p>
      <ul>
        {config.users.map((u) => (
          <li key={u.email}>
            <span className={styles.mono}>{u.email}</span>
            {u.name && <span className={styles.muted}> · {u.name}</span>}
          </li>
        ))}
      </ul>
      <p>
        Password <span className={styles.mono}>{config.password}</span>
      </p>
    </section>
  );
}

export function SignInPage() {
  const { state, config, signIn } = useAuth();
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: Values) => {
    setFailure(null);
    setFailure(await signIn(values.email.trim(), values.password));
  };

  const notice = state.status === "signed-out" ? state.notice : null;
  const message = failure ? FAILURES[failure] : notice;

  return (
    <main className={styles.page}>
      <div className={`panel ${styles.card}`}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">
            A
          </span>
          <span className={styles.word}>Accountable</span>
        </div>
        <p className={styles.tagline}>Every deal, accounted for.</p>
        <h1 className={styles.title}>Sign in</h1>
        <form
          className={formStyles.form}
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <Field id="email" label="Email" error={errors.email?.message}>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="input"
              {...invalid("email", errors.email?.message)}
              {...register("email")}
            />
          </Field>
          <Field
            id="password"
            label="Password"
            error={errors.password?.message}
          >
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="input"
              {...invalid("password", errors.password?.message)}
              {...register("password")}
            />
          </Field>
          <button
            type="submit"
            className={`btn btn-primary ${styles.submit}`}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
          {message && (
            <p className={styles.message} role="alert">
              <Icon name="warning" size={16} />
              {message}
            </p>
          )}
        </form>
        <p className={styles.help}>
          No account? Ask whoever runs Accountable to add you.
        </p>
        {config?.mode === "test" && <TestUsers config={config} />}
      </div>
    </main>
  );
}
