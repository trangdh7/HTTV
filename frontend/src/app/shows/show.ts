export interface Show {
  id: number;
  title: string;
  genre: string;
  description: string;
  year: number;
  rating: number;
}

export type ShowInput = Omit<Show, 'id'>;
