export { setupAuth, isAuthenticated, getSession, requireRole, canRecordPayment, canView, canEdit, isAdmin } from "./replitAuth";
export { authStorage, type IAuthStorage } from "./storage";
export { registerAuthRoutes } from "./routes";
