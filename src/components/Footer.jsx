import './Footer.css';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>Pexuno · Your images are processed on your device and never uploaded.</p>
        <nav aria-label="Footer">
          <a href="/privacy.html">Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
