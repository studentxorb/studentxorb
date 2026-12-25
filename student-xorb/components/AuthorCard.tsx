import Image from 'next/image';
import { Article } from '../types';

type Props = {
  author: string;
  authorBio?: string;
  imageUrl?: string; // optional avatar
};

export default function AuthorCard({ author, authorBio, imageUrl }: Props) {
  return (
    <div className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg mb-6">
      {imageUrl ? (
        <Image src={imageUrl} alt={author} width={64} height={64} className="rounded-full" />
      ) : (
        <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center text-white text-lg">
          {author.charAt(0)}
        </div>
      )}
      <div>
        <p className="font-semibold text-lg">{author}</p>
        {authorBio && <p className="text-sm text-gray-600">{authorBio}</p>}
      </div>
    </div>
  );
}
