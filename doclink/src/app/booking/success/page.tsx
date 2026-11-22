import Navbar from "../../../components/Navbar";
import Footer from "../../../components/Footer";
import BookingConfirmation from "../../../components/booking/BookingConfirmation";

export default function BookingSuccessPage() {
  return (
    <>
      <Navbar />
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <BookingConfirmation />
        </div>
      </main>
      <Footer />
    </>
  );
}
