/** Consultas del dashboard de Reputación (ECOMM-152). */
export type Strike = {
    id: string; createdAt: string; target: 'SELLER' | 'CUSTOMER'; category: string; categoryLabel: string; reason: string;
    status: 'ACTIVE' | 'ANNULLED' | 'RESOLVED'; orderCode: string | null; workshopId: string; workshopName: string;
    customerId: string | null; customerName: string | null; closedAt: string | null; closedReason: string | null;
};
export type SellerReputation = { sellerProfileId: string; workshopName: string; slug: string; status: string; active: number; max: number; blocked: boolean; total: number; lastStrikeAt: string | null };
export type CustomerReputation = { customerId: string; name: string; email: string; active: number; max: number; blocked: boolean; total: number; workshops: number; lastStrikeAt: string | null; suspended: boolean };
export type OrderPreview = { orderId: string; orderCode: string; state: string; customerId: string; customerName: string; active: number; max: number; blocked: boolean; alreadyStruck: boolean; workshopStrikeActive: boolean };
export type Category = { code: string; label: string };

const STRIKE = 'id createdAt target category categoryLabel reason status orderCode workshopId workshopName customerId customerName closedAt closedReason';
const SELLER = 'sellerProfileId workshopName slug status active max blocked total lastStrikeAt';
const CUSTOMER = 'customerId name email active max blocked total workshops lastStrikeAt suspended';

export const categoriesQuery = `query ReputationCategories($target: ReputationTarget!) { reputationCategories(target: $target) { code label } }`;
export const sellersQuery = `query SellerReputations($search: String, $onlyWithStrikes: Boolean) { sellerReputations(search: $search, onlyWithStrikes: $onlyWithStrikes) { ${SELLER} } }`;
export const customersQuery = `query CustomerReputations($search: String) { customerReputations(search: $search) { ${CUSTOMER} } }`;
export const strikesQuery = `query ReputationStrikes($target: ReputationTarget!, $sellerProfileId: ID, $customerId: ID) { reputationStrikes(target: $target, sellerProfileId: $sellerProfileId, customerId: $customerId) { ${STRIKE} } }`;
export const myWorkshopQuery = `query MyWorkshopReputation { myWorkshopReputation { ${SELLER} } }`;
export const orderPreviewQuery = `query ReputationOrderPreview($orderCode: String!) { reputationOrderPreview(orderCode: $orderCode) { orderId orderCode state customerId customerName active max blocked alreadyStruck workshopStrikeActive } }`;
export const issueSellerStrikeMutation = `mutation IssueSellerStrike($input: IssueSellerStrikeInput!) { issueSellerStrike(input: $input) { id } }`;
export const issueCustomerStrikeMutation = `mutation IssueCustomerStrike($input: IssueCustomerStrikeInput!) { issueCustomerStrike(input: $input) { id } }`;
export const annulMutation = `mutation AnnulReputationStrike($id: ID!, $reason: String!) { annulReputationStrike(id: $id, reason: $reason) { id } }`;
export const restoreSellerMutation = `mutation RestoreSellerAccess($sellerProfileId: ID!, $note: String!) { restoreSellerAccess(sellerProfileId: $sellerProfileId, note: $note) { sellerProfileId } }`;
export const restoreCustomerMutation = `mutation RestoreCustomerAccess($customerId: ID!, $note: String!) { restoreCustomerAccess(customerId: $customerId, note: $note) { customerId } }`;

export const errorText = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '').split('\n')[0] : fallback);
export const dateTime = (value: string | null | undefined) => value ? new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
