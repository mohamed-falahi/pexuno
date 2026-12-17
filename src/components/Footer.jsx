import './Footer.css';

const TOOL_LINKS = [
  ['/tools/compress-image/', 'Compress images'],
  ['/tools/resize-image/', 'Resize images'],
  ['/tools/crop-image/', 'Crop images'],
  ['/tools/webp-to-png/', 'WebP to PNG'],
  ['/tools/png-to-webp/', 'PNG to WebP'],
  ['/tools/jpg-to-webp/', 'JPG to WebP'],
  ['/tools/png-to-jpg/', 'PNG to JPG'],
];

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>Pexuno · Your images are processed on your device and never uploaded.</p>
        <nav aria-label="Footer">
          {TOOL_LINKS.map(([href, label]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
          <a href="/privacy.html">Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
