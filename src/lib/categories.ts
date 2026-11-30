export interface CategoryMeta {
  slug: 'natura' | 'architektura' | 'minimalizm' | 'kosmos';
  name: string;
  description: string;
  seoDescription: string;
}

export const CATEGORIES: Record<CategoryMeta['slug'], CategoryMeta> = {
  natura: {
    slug: 'natura',
    name: 'Natura',
    description: 'Górskie granie, zamglone lasy i spokojne krajobrazy w wysokiej rozdzielczości.',
    seoDescription: 'Darmowe tapety z natury w 4K, 2K, Full HD i na telefon. Góry, lasy i pejzaże.',
  },
  architektura: {
    slug: 'architektura',
    name: 'Architektura',
    description: 'Gra światła na betonie, modernistyczne linie i nocny klimat wielkich miast.',
    seoDescription: 'Tapety architektoniczne 4K i na telefon. Minimalistyczny beton, geometria i nocne miasto.',
  },
  minimalizm: {
    slug: 'minimalizm',
    name: 'Minimalizm',
    description: 'Czyste formy, przestrzeń oddechu i spokojne palety barw dla przejrzystego pulpitu.',
    seoDescription: 'Minimalistyczne tapety na pulpit i telefon w 4K. Spokojne kolory i czysta kompozycja.',
  },
  kosmos: {
    slug: 'kosmos',
    name: 'Kosmos',
    description: 'Mgławice, odległe planety i głębia nocnego nieba w detalicznej astrofotografii.',
    seoDescription: 'Tapety kosmiczne w 4K, QHD i Full HD. Mgławice, planety i gwiazdy na pulpit oraz telefon.',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORIES);

export function getCategoryMeta(slug: string): CategoryMeta {
  return (
    CATEGORIES[slug as CategoryMeta['slug']] ?? {
      slug: 'natura',
      name: slug,
      description: '',
      seoDescription: '',
    }
  );
}
