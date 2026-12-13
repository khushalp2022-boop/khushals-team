CREATE TABLE customer_access (shop TEXT NOT NULL, customer TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, PRIMARY KEY(shop,customer));
