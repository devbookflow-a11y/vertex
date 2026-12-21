import React from 'react';

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg';

interface BrandLogoProps {
  size?: BrandLogoSize;
  alt?: string;
  className?: string;
}

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-5 w-5 rounded-md',
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-10 w-10 rounded-xl',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  alt = 'Vertex',
  className = '',
}) => {
  return (
    <img
      src="/icon-192x192.png"
      alt={alt}
      decoding="async"
      draggable={false}
      className={`${SIZE_CLASSES[size]} object-cover shrink-0 select-none ring-1 ring-black/10 dark:ring-white/15 shadow-sm ${className}`.trim()}
    />
  );
};
