CREATE TABLE phone_logins (shop TEXT NOT NULL, customer TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, digest TEXT NOT NULL, PRIMARY KEY(shop,customer));
