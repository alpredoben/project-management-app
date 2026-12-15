import { getPublicUrlExpression } from '@/shared/libs/helper';
import { useState } from 'react';

export function WorkspaceLogoThumbnail({ url, name }: { url?: string | null; name: string }) {
    const [imageError, setImageError] = useState(false);
    const fullUrl = url ? getPublicUrlExpression(url) : null;

    if (fullUrl && !imageError) {
        return (
            <img
                src={fullUrl}
                alt={name}
                onError={() => setImageError(true)}
                className="h-8 w-8 shrink-0 rounded-lg object-cover border border-gray-200/80 dark:border-gray-700/80 shadow-xs"
            />
        );
    }

    const initials =
        name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0] ?? '')
            .join('')
            .toUpperCase() || 'WS';

    return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-tr from-brand-600 to-indigo-500 text-xs font-bold text-white shadow-xs">
            {initials}
        </div>
    );
}
