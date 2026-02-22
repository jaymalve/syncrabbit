import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import CodeShowcase from "@/components/CodeShowcase";
import Features from "@/components/Features";
import Pricing from "@/components/Pricing";
import ClosingCTA from "@/components/ClosingCTA";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <CodeShowcase />
        <Features />
        <Pricing />
        <ClosingCTA />
      </main>
      <Footer />
    </>
  );
}
