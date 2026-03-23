/**
 * Formats social handles into full profile URLs
 */
export const formatSocialHandle = (platform: string, input: string): string => {
  input = input.trim();
  if (!input) return "";
  if (input.startsWith("http")) return input;

  switch (platform) {
    case "Instagram":
      return `https://www.instagram.com/${input.replace("@", "")}`;
    case "Twitter/X":
      return `https://x.com/${input.replace("@", "")}`;
    case "LinkedIn":
      return `https://www.linkedin.com/in/${input.replace("@", "")}`;
    case "GitHub":
      return `https://github.com/${input.replace("@", "")}`;
    default:
      return input;
  }
};

/**
 * City to Country mapping for localized setup
 */
export const CITY_TO_COUNTRY: Record<string, string> = {
  "San Francisco": "USA",
  "New York": "USA",
  "Austin": "USA",
  "London": "UK",
  "Bangalore": "India",
  "Mumbai": "India",
  "Berlin": "Germany",
  "Toronto": "Canada",
  "Singapore": "Singapore",
  "Dubai": "UAE",
};

export const TOP_CITIES = Object.keys(CITY_TO_COUNTRY);
export const TOP_COUNTRIES = [...new Set(Object.values(CITY_TO_COUNTRY))];

/**
 * Validates the current setup step
 */
export const validateStep = (currentStep: number, data: any): string | null => {
    switch (currentStep) {
      case 1:
        if (!data.fullName) return "Full Name is required";
        if (!data.username) return "Username is required";
        if (!data.role) return "Please select a role";
        if (data.role === "Other 🌐" && !data.customRole.trim())
          return "Please specify your role";
        if (!data.level) return "Please select your level";
        if (!data.avatarUrl) return "Profile photo is required";
        break;
      case 2:
        if (!data.goal) return "Please select a goal";
        if (data.targetAudience.length === 0)
          return "Select at least one audience";
        if (data.action.length === 0) return "Select at least one action";
        break;
      case 3:
        if (data.primaryField.length === 0) return "Select your primary field";
        if (data.skills.length < 3) return "Select at least 3 skills";
        if (!data.yearsExperience) return "Select years of experience";
        break;
      case 4:
        if (!data.vibe) return "Select a vibe";
        if (!data.baseStyle) return "Select a base style";
        if (!data.energy) return "Select an energy level";
        break;
      case 5:
        if (!data.city || !data.country) return "City and Country are required";
        if (
          !data.socialLinks.some((l: any) => l.url.length > 0) &&
          !data.socialLinks.length
        )
          return "Add at least one social profile";
        break;
      case 6:
        if (!data.visibility) return "Select visibility";
        break;
    }
    return null;
  };
