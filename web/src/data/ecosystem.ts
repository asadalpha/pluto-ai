import ecosystemJson from "./ecosystem.json";
import {
  formatExternalInstallCmd,
  type EcosystemCategory,
  type EcosystemSkill,
} from "@/lib/types";

export const ECOSYSTEM_SKILLS: EcosystemSkill[] =
  ecosystemJson as EcosystemSkill[];

export function getAllEcosystemSkills(): EcosystemSkill[] {
  return ECOSYSTEM_SKILLS;
}

export function getEcosystemSkillsByCategory(
  category: EcosystemCategory | "all"
): EcosystemSkill[] {
  if (category === "all") return ECOSYSTEM_SKILLS;
  return ECOSYSTEM_SKILLS.filter((item) => item.category === category);
}

export function searchEcosystemSkills(
  query: string,
  category?: string
): (EcosystemSkill & { installCommand: string })[] {
  const q = query.trim().toLowerCase();
  const cat = category?.trim().toLowerCase();

  return ECOSYSTEM_SKILLS.filter((item) => {
    if (cat && item.category !== cat) return false;
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.repo.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }).map((item) => ({
    ...item,
    installCommand: formatExternalInstallCmd(item.repo, item.skillFlag),
  }));
}
