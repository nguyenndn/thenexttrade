import { redirect } from "next/navigation";

export default function LegacyLearningRedirectPage() {
    redirect("/dashboard/academy");
}
