
'use client';

import { createLocalLink } from '@/utilities/links';
import { useState } from 'react';
import Image from 'next/image';

/**
 * Clean WordPress output safely.
 */
const normalizeWordPressHTML = (html) => {
  if (!html) return html;

  return html
    // Classic WP captions
    .replace(/\[caption[^\]]*\]/g, '')
    .replace(/\[\/caption\]/g, '')

    // Remove gallery shortcodes (rendered separately)
    .replace(/\[gallery\b[^\]]*\]/gi, '')

    // Gutenberg captions
    .replace(/<figcaption[^>]*>.*?<\/figcaption>/gis, '')

    // Convert WordPress paragraph breaks between inline spans
    .replace(
      /(<span[^>]*>.*?<\/span>)\s*\n\s*(<span[^>]*>)/gis,
      '$1</p><p>$2'
    )

    // Force block separation after images
    .replace(/(<img[^>]*>)/g, '$1\n');
};

/**
 * Fix internal links
 */
const processLinks = (html) => {
  if (!html) return html;

  return html.replace(
    /<a\s+([^>]*href="([^"]+)"[^>]*)>/gi,
    (match, attrs, href) => {
      const newHref = createLocalLink(href);
      return `<a ${attrs.replace(href, newHref)}>`;
    }
  );
};

/**
 * Render WordPress gallery images.
 *
 * galleryImages should be passed from the parent:
 * [{ id, source_url, alt_text, media_details }]
 */
const GalleryImages = ({ images = [] }) => {
  if (!images.length) return null;

  return (
    <div className="my-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {images.map((image) => (
        <a
          key={image.id}
          href={image.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden"
        >
          <Image
            src={image.source_url}
            alt={image.alt_text || ''}
            width={image.media_details?.width || 1200}
            height={image.media_details?.height || 800}
            className="h-64 w-full object-cover transition-transform duration-300 hover:scale-105"
          />
        </a>
      ))}
    </div>
  );
};

const WysiwygContent = ({
  content,
  className = '',
  galleryImages = [],
  ...otherProps
}) => {
  const [expanded, setExpanded] = useState(false);

  if (!content) return null;

  const [beforeMore, afterMore] = content.split('<!--more-->');

  // 1. CLEAN WP OUTPUT
  const cleanBefore = normalizeWordPressHTML(beforeMore);
  const cleanAfter = normalizeWordPressHTML(afterMore);

  // 2. PROCESS LINKS
  const processedBefore = processLinks(cleanBefore);
  const processedAfter = processLinks(cleanAfter);

  // 3. FIND GALLERY SHORTCODES
  const galleryRegex = /\[gallery\b[^\]]*\]/gi;

  const renderContent = (html) => {
    if (!html) return null;

    const parts = [];
    let lastIndex = 0;
    let match;
    let galleryIndex = 0;

    while ((match = galleryRegex.exec(html)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          type: 'html',
          content: html.slice(lastIndex, match.index),
          key: `html-${parts.length}`,
        });
      }

      const idsMatch = match[0].match(/\bids\s*=\s*["']([^"']+)["']/i);

      const ids = idsMatch
        ? idsMatch[1]
            .split(',')
            .map((id) => Number(id.trim()))
            .filter((id) => Number.isInteger(id) && id > 0)
        : [];

      const images = ids
        .map((id) => galleryImages.find((image) => Number(image.id) === id))
        .filter(Boolean);

      if (images.length) {
        parts.push({
          type: 'gallery',
          images,
          key: `gallery-${galleryIndex++}`,
        });
      }

      lastIndex = galleryRegex.lastIndex;
    }

    if (lastIndex < html.length) {
      parts.push({
        type: 'html',
        content: html.slice(lastIndex),
        key: `html-${parts.length}`,
      });
    }

    return parts.map((part) => {
      if (part.type === 'gallery') {
        return (
          <GalleryImages
            key={part.key}
            images={part.images}
          />
        );
      }

      return (
        <div
          key={part.key}
          dangerouslySetInnerHTML={{ __html: processLinks(part.content) }}
        />
      );
    });
  };

  return (
    <div
      className={`WysiwygContent ${className}
        [&_ol]:list-decimal [&_ol]:pl-5
        [&_ul]:list-disc [&_ul]:pl-5
        [&_img]:block [&_img]:mb-4
        [&_p]:mb-4`}
      {...otherProps}
    >
      {/* MAIN CONTENT */}
      {renderContent(beforeMore)}

      {/* READ MORE */}
      {afterMore && (
        <div>
          {expanded && renderContent(afterMore)}

          <span
            onClick={() => setExpanded(!expanded)}
            style={{
              cursor: 'pointer',
              textDecoration: 'underline',
              display: 'inline-block',
              marginTop: '0.25em',
            }}
          >
            {expanded ? 'Read Less ↑' : 'Read More ↓'}
          </span>
        </div>
      )}
    </div>
  );
};

export default WysiwygContent;
