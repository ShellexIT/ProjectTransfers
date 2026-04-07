import validator from "validator";

export function verifyEmailInput(email: string): boolean {
  //validator check for RFC standard of email formats  
  // maximmal total length 254 
  // maximal local length on 64 
  // maximal domain length is 
  return validator.isEmail(email)
}