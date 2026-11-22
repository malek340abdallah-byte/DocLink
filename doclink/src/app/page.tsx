
import Navbar from "../components/Navbar";
import HeroSection from "../components/HeroSection";
import SearchBar from "../components/SearchBar";
import Specialties from "../components/Specialties";
import HowItWorks from "../components/HowItWorks";
import Footer from "../components/Footer";

export default function Home() {
  return (
    <>
      <Navbar />

      <main className="flex-1">
        <HeroSection />
        <SearchBar />
        <Specialties />
        <HowItWorks />
      </main>

      <Footer />
    </>
  );
}
