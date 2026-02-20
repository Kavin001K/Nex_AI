/**
 * AI Utility Functions
 * collection of client-side AI generation logic using Google Gemini
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Gemini
// Ensure you have EXPO_PUBLIC_GEMINI_API_KEY in your .env file
const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || "";
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

interface BioInput {
    display_name: string;
    professional_title: string;
    role_category: string;
    skills: string[]; // Array of strings
    tagline: string;
    city: string;
    country: string;
    personalities?: string[]; // Optional: from brand
    goals?: string[]; // Optional: from purpose
}

/**
 * Generates a bio based on user profile data using Google Gemini.
 * Returns both a full bio and a short bio (truncated).
 * Falls back to template-based generation if API fails or key is missing.
 */
export async function generateBio(input: BioInput): Promise<{ full_bio: string; short_bio: string }> {
    // 1. Try Gemini API first
    if (GEMINI_API_KEY) {
        try {
            const model = genAI.getGenerativeModel({ model: "gemini-pro" });

            const prompt = `
            You are a professional personal branding expert. Write a bio for a user with the following profile:
            - Name: ${input.display_name}
            - Title: ${input.professional_title}
            - Role: ${input.role_category}
            - Skills: ${input.skills.join(", ")}
            - Tagline: ${input.tagline}
            - Location: ${input.city}, ${input.country}
            - Personality: ${input.personalities?.join(", ") || "Professional"}
            - Goals: ${input.goals?.join(", ") || "Growth"}

            Output JSON only with keys "full_bio" (max 500 chars) and "short_bio" (max 160 chars).
            Tone should be ${input.personalities?.join(", ") || "professional"}.
            Do not include Markdown code blocks. Just the raw JSON string.
            `;

            const result = await model.generateContent(prompt);
            const response = result.response;
            const text = response.text();

            // Clean up if model adds markdown
            const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
            const json = JSON.parse(cleanText);

            return {
                full_bio: json.full_bio,
                short_bio: json.short_bio
            };

        } catch (error) {
            console.error("Gemini API Error:", error);
            // Fallback to template if API fails
        }
    }

    // 2. Fallback: Template-based Generation (Original Logic)
    console.log("Using fallback template generation");

    const name = input.display_name.trim();
    const title = input.professional_title.trim();
    const role = input.role_category;
    const skillList = input.skills.map(s => s.trim()).filter(Boolean);
    const city = input.city.trim();
    const country = input.country.trim();
    const tagline = input.tagline.trim();
    const personalities = input.personalities || [];
    const goals = input.goals || [];

    // Build contextual sentences
    const openers = [
        name ? `${name} is` : "I am",
        name ? `Hey, I'm ${name} —` : "Hey —",
        name ? `${name},` : "",
    ];
    let opener = openers[Math.floor(Math.random() * openers.length)];

    // Adjust opener based on personality
    if (personalities.includes("Bold")) {
        opener = name ? `${name}.` : "I'm here to build.";
    } else if (personalities.includes("Friendly")) {
        opener = name ? `Hi, I'm ${name}! 👋` : "Hello there! 👋";
    }

    let bio = opener;
    if (title && role) {
        bio += ` a ${title} specializing in ${role.toLowerCase()} work.`;
    } else if (title) {
        bio += ` a passionate ${title}.`;
    } else if (role) {
        bio += ` a dedicated ${role.toLowerCase()} professional.`;
    } else {
        bio += " a creative professional building impactful solutions.";
    }

    // Add personality flavor
    if (personalities.length > 0) {
        const p = personalities.slice(0, 2).join(" and ");
        bio += ` Known for being ${p.toLowerCase()}, I approach every challenge with a unique perspective.`;
    }

    if (tagline) {
        bio += ` ${tagline}.`;
    }

    if (skillList.length > 0) {
        const topSkills = skillList.slice(0, 4);
        if (topSkills.length === 1) {
            bio += ` Expert in ${topSkills[0]}.`;
        } else {
            const last = topSkills.pop();
            const s = topSkills.join(", ");
            if (s) {
                bio += ` My core expertise includes ${s} and ${last}.`;
            } else {
                bio += ` My core expertise includes ${last}.`;
            }
        }
    }

    // Add goals/purpose
    if (goals.length > 0) {
        const g = goals[0].toLowerCase();
        bio += ` Currently focused on ${g}.`;
    }

    if (city && country) {
        bio += ` Based in ${city}, ${country}.`;
    } else if (country) {
        bio += ` Based in ${country}.`;
    }

    const closers = [
        "Always learning, always building.",
        "Let's connect and build something extraordinary together.",
        "Driven by curiosity and a commitment to excellence.",
        "On a mission to make a meaningful impact through tech.",
        "Exploring the intersection of design, code, and human connection.",
    ];

    // Select closer based on goal if available
    let closer = closers[Math.floor(Math.random() * closers.length)];
    if (goals.includes("Get Clients")) {
        closer = "Open to new collaborations and exciting project opportunities.";
    } else if (goals.includes("Get hired")) {
        closer = "Looking for my next big challenge in a high-impact team.";
    }

    bio += " " + closer;

    const full_bio = bio.trim();
    const short_bio = full_bio.substring(0, 160).trim() + (full_bio.length > 160 ? "..." : "");

    return { full_bio, short_bio };
}
