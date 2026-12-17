import { HomeClient } from "@/components/HomeClient";
import { getAllSkillSummaries } from "@/lib/skills";

export default function HomePage() {
  const skills = getAllSkillSummaries();
  return <HomeClient skills={skills} />;
}
