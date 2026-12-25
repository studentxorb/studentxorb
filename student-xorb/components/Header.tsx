import Link from 'next/link';
import { Bars3Icon } from '@heroicons/react/24/outline';

export default function Header() {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">Student X&apos;Orb</h1>
        <nav className="hidden md:flex space-x-4">
          <Link href="#" className="text-gray-600 hover:text-gray-900">Home</Link>
          <Link href="#" className="text-gray-600 hover:text-gray-900">Categories</Link>
          <Link href="#" className="text-gray-600 hover:text-gray-900">About</Link>
          <Link href="#" className="text-gray-600 hover:text-gray-900">Contact</Link>
        </nav>
        {/* Mobile menu button – placeholder */}
        <button className="md:hidden text-gray-600">
          <Bars3Icon className="h-6 w-6" />
        </button>
      </div>
    </header>
  );
}
