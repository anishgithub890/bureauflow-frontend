import { Alert, AlertDescription } from "@/components/ui/alert";

const NOTICES: Record<string, Readonly<{ text: string; isProblem: boolean }>> = {
  logged_out: { text: "You are logged out.", isProblem: false },
  logged_out_partly: {
    text: "You are logged out of BureauFlow, but the login service did not answer. On a shared computer, close the browser too.",
    isProblem: true,
  },
  session_ended: { text: "Your session has ended. Please log in again.", isProblem: true },
  login_expired: { text: "That login took too long or was already used. Please log in again.", isProblem: true },
  login_failed: { text: "Login did not work. Please try again.", isProblem: true },
  unavailable: { text: "The login service is not available right now. Please try again in a moment.", isProblem: true },
};

/** Explains why the user is on the login page. Unknown codes show nothing. */
export function LoginNotice({ code }: Readonly<{ code: string | undefined }>) {
  const notice = code && Object.hasOwn(NOTICES, code) ? NOTICES[code] : undefined;
  if (!notice) return null;
  return (
    <Alert variant={notice.isProblem ? "destructive" : "default"} role={notice.isProblem ? "alert" : "status"}>
      <AlertDescription>{notice.text}</AlertDescription>
    </Alert>
  );
}
