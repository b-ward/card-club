import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"Card Club · 500, German Bridge & Trio",description:"Play Australian 500, German Bridge and Trio with friends or practise against the computer.",manifest:"/manifest.webmanifest",appleWebApp:{capable:true,title:"Card Club"},icons:{icon:"/favicon.svg",apple:"/icon-180.png"}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en-AU"><body>{children}</body></html>}
