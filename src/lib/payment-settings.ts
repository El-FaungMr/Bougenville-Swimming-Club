export interface BankAccountSetting {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  isActive: boolean;
}

export interface PaymentSettings {
  qrisEnabled: boolean;
  qrisImageUrl: string;
  qrisLabel: string;
  bankTransferEnabled: boolean;
  bankAccounts: BankAccountSetting[];
  cashEnabled: boolean;
  cashInstruction: string;
  updatedAt?: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  qrisEnabled: false,
  qrisImageUrl: "",
  qrisLabel: "QRIS Bougenville Swimming Club",
  bankTransferEnabled: true,
  bankAccounts: [
    {
      id: "seabank-default",
      bankName: "SeaBank",
      accountNumber: "",
      accountHolder: "Fahd Maulana Malik Akbar",
      isActive: true,
    },
  ],
  cashEnabled: true,
  cashInstruction:
    "Pembayaran tunai (cash) dibayarkan langsung kepada pelatih di kolam renang sebelum sesi latihan pertama dimulai.",
};
