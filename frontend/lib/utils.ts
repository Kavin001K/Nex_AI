export const getOptimizedImageUrl = (url: string | null, width = 200) => {
    if (!url) return null;
    // If it's a Supabase Storage URL, append transformation params
    if (url.includes('supabase.co')) {
        const separator = url.includes('?') ? '&' : '?';
        return `${url}${separator}width=${width}&resize=cover&quality=80`;
    }
    return url;
};
