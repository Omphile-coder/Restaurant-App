export type MenuItem = {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  image: string;
};

export type MenuInput = Omit<MenuItem, "id">;
