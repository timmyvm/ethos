import { AuthForm } from "@/components/AuthForm";

/**
 * Sign-up. Most people come from "Put your name on it" (app/welcome/name) with
 * their first recording: nobody is asked for an account before they have heard
 * what Ethos hears (lib/account-gate.ts).
 */
export default function SignUpPage() {
  return <AuthForm mode="signup" />;
}
