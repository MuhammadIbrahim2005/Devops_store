// All data comes from Magento's GraphQL API. Nothing is hardcoded.
const ENDPOINT = import.meta.env.VITE_GRAPHQL_ENDPOINT || "/graphql";

async function gql(query, variables) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Magento responded ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data;
}

const CARD = `
  uid sku name url_key rating_summary review_count
  small_image { url label }
  price_range { minimum_price { final_price { value currency } } }
`;

export const getCategories = () =>
  gql(`{ categoryList { children { uid name url_key image } } }`).then(
    (d) => d.categoryList[0]?.children || []
  );

export const getProducts = ({ sort = "position", pageSize = 8, categoryUid } = {}) =>
  gql(
    `query($pageSize:Int,$sort:ProductAttributeSortInput,$filter:ProductAttributeFilterInput){
      products(pageSize:$pageSize, sort:$sort, filter:$filter){ items{ ${CARD} } } }`,
    {
      pageSize,
      sort: { [sort]: "ASC" },
      filter: categoryUid ? { category_uid: { eq: categoryUid } } : {},
    }
  ).then((d) => d.products.items);

export const getProduct = (urlKey) =>
  gql(
    `query($k:String!){ products(filter:{url_key:{eq:$k}}){ items{
      ${CARD}
      description { html }
      short_description { html }
      media_gallery { url label disabled position }
      reviews(pageSize:20){ items{ nickname summary text average_rating created_at } }
    } } }`,
    { k: urlKey }
  ).then((d) => d.products.items[0] || null);

// Latest reviews across the catalogue, for the homepage "Happy customers" wall.
export const getLatestReviews = () =>
  gql(`{ products(pageSize:12, filter:{}){ items{ name url_key small_image{url}
      reviews(pageSize:3){ items{ nickname summary text average_rating created_at } } } } }`)
    .then((d) =>
      d.products.items
        .flatMap((p) => p.reviews.items.map((r) => ({ ...r, product: p.name, image: p.small_image?.url })))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 6)
    );

export const getRatingsMeta = () =>
  gql(`{ productReviewRatingsMetadata{ items{ id name values{ value_id value } } } }`)
    .then((d) => d.productReviewRatingsMetadata.items);

export const submitReview = async ({ sku, nickname, summary, text, stars }) => {
  const meta = await getRatingsMeta();
  const ratings = meta.map((m) => ({
    id: m.id,
    value_id: (m.values[stars - 1] || m.values[m.values.length - 1]).value_id,
  }));
  return gql(
    `mutation($i:CreateProductReviewInput!){ createProductReview(input:$i){ review{ nickname } } }`,
    { i: { sku, nickname, summary, text, ratings } }
  );
};

export const price = (p) => {
  const v = p?.price_range?.minimum_price?.final_price;
  return v ? new Intl.NumberFormat(undefined, { style: "currency", currency: v.currency }).format(v.value) : "";
};
// Magento rating_summary is 0–100
export const stars5 = (summary) => Math.round(((summary || 0) / 100) * 5 * 10) / 10;
