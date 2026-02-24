export default function Footer() {
  return (
    <footer className="border-t border-[#2a2820] px-6 py-8 md:px-12 lg:px-20">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 md:flex-row">
        <p className="text-[0.8125rem] text-[#A1A1AA]">
          Built &amp; maintained by{" "}
          <a
            href="https://github.com/jaymalave"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FAFAFA] transition-colors"
          >
            @jaymalave
          </a>
        </p>
        <p className="text-[0.8125rem] text-[#A1A1AA]">
          &copy; {new Date().getFullYear()} syncrabbit
        </p>
      </div>
    </footer>
  );
}
