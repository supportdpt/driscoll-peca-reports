import "./globals.css";

export const metadata = {
  title: "Driscoll-Peca Reports",
  description: "Weekly property performance reporting for Driscoll-Peca Real Estate Team",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
