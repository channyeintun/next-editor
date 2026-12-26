import { useGitHubStars } from "../hooks/useGitHubStars";
import LandingPage from "./LandingPage";

/** Adds browser-only data to the server-renderable landing view. */
export default function LandingPageRoute() {
  const starCount = useGitHubStars();
  return <LandingPage starCount={starCount} />;
}
