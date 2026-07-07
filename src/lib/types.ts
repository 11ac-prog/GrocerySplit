export type Roommate = {
  id: string;
  name: string;
  created_at: string;
};

export type Session = {
  id: string;
  store_name: string | null;
  purchase_date: string | null;
  receipt_url: string | null;
  tax: number;
  created_at: string;
};

export type ItemShare = {
  id: string;
  item_id: string;
  roommate_id: string;
  share: number;
};

export type Item = {
  id: string;
  session_id: string;
  name: string;
  price: number;
  quantity: number;
  item_shares?: ItemShare[];
};

export type SessionDetail = Session & {
  roommates: Roommate[];
  items: Item[];
};

export type ExtractedItem = {
  name: string;
  price: number;
  quantity: number;
};

export type TotalMismatch = {
  expected: number;
  computed: number;
  diff: number;
};

export type ExtractedReceipt = {
  store_name: string | null;
  purchase_date: string | null;
  items: ExtractedItem[];
  tax: number;
  total: number | null;
  receipt_url: string | null;
  totalMismatch: TotalMismatch | null;
};
