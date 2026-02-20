export const getOptimizedImageUrl = (url: string | null, width = 200) => {
    if (!url) return null;
    // If it's a Supabase Storage URL, append transformation params
    if (url.includes('supabase.co')) {
        return `${url}?width=${width}&resize=cover&quality=80`;
    }
    return url;
};

export const normalizeHttpUrl = (url: string | null | undefined) => {
    if (!url) return null;
    const trimmed = url.trim();
    if (!trimmed) return null;

    const withProtocol = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;

    try {
        const parsed = new URL(withProtocol);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return null;
        }
        return parsed.toString();
    } catch {
        return null;
    }
};
