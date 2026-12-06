/**
 * Your lead app — change these words and they change everywhere. Which deliveries are on (Google Sheets, Telegram,
 * the instant reply) is switched on the Settings screen.
 */
export const leadsConfig = {
  /** Your business name: the sender name of the instant reply. */
  brand: "Bright Studio",
  /**
   * The instant reply a lead gets by email when it is switched on (works on Apiway). {{first_name|there}} and
   * {{name}} put the person's name.
   */
  reply: {
    subject: "Thanks — we got your request",
    text: "Hi {{first_name|there}},\n\nThank you for your request. We will call or write to you within one working day.\n\nBright Studio",
  },
};
