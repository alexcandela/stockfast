import { Category } from '../interfaces/category';

/** Categories seeded in the database (same ids). `icon` is a value for the --ico property of .ico */
export const CATEGORIES: (Category & { icon: string })[] = [
  { id: 1, name: 'Electrónica', icon: 'url(/assets/icons/cat-electronics.svg)' },
  { id: 2, name: 'Ropa', icon: 'url(/assets/icons/cat-clothes.svg)' },
  { id: 3, name: 'Calzado', icon: 'url(/assets/icons/cat-shoes.svg)' },
  { id: 4, name: 'Juguetes', icon: 'url(/assets/icons/cat-toys.svg)' },
  { id: 5, name: 'Accesorios', icon: 'url(/assets/icons/cat-accessories.svg)' },
  { id: 6, name: 'Joyas', icon: 'url(/assets/icons/cat-jewelry.svg)' },
  { id: 7, name: 'Relojes', icon: 'url(/assets/icons/cat-watches.svg)' },
];

export const categoryIcon = (id: number | string): string | undefined =>
  CATEGORIES.find((category) => category.id === Number(id))?.icon;
