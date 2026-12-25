import Image from 'next/image';

export default function Hero() {
  return (
    <section
      className="relative h-96 bg-cover bg-center flex items-center justify-center text-white"
      style={{
        backgroundImage:
          "url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80')",
      }}
    >
      <div className="relative z-10 text-center max-w-2xl">
        <h2 className="text-4xl font-extrabold mb-4">Leading the Future of Education</h2>
        <p className="text-lg">Insightful articles, expert opinions, and the latest trends shaping learning worldwide.</p>
      </div>
      <div className="absolute inset-0 bg-black opacity-30" />
    </section>
  );
}
