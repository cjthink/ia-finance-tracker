# CJ's Notion Finance Tracker

## Project Description
(COMTECH) It simulates a simple finance tracking process where a one records income and expenses in a local web app. 

The app sends each transaction to a Notion database through the Notion API, then reads the stored records back into a dashboard.

The goal is to show how a business process can move from data entry, to storage, to decision-making output.

## APIs Used
- Notion API was used to create transaction pages and finance records from a Notion data source.

## Setup Instructions
1. Create a Notion database -> "Finance Tracker".
2. Add a database table with these exact properties:
   - `Name` as Title
   - `Type` as Select, with `Income` and `Expense`
   - `Amount` as Number
   - `Category` as Select
   - `Date` as Date
   - `Payment Method` as Select
   - `Notes` as Text
3. Create a Notion internal integration (through https://www.notion.so/profile/integrations/internal)
4. Share the Notion database with your integration through the database’s Connections menu.
5. Create a new file named `.env`.
6. Add your `NOTION_TOKEN` (Installation access token) and `NOTION_DATA_SOURCE_ID` (32 digit Source ID).
7. Run in terminal:
- npm install
- npm start

8. Open `http://localhost:3000`.

## Data Integration Explanation
The workflow starts when the user submits a transaction form. The UI sends the form data to the Node/Express backend. The backend validates the data and sends a  request to Notion then stores the transaction as a new row in the finance database.

The dashboard then calls the backend to retrieve transactions from Notion. The backend queries the Notion data source, converts Notion page properties into regular JavaScript objects, and returns them to the frontend.

The frontend computes the total income, total expenses, balance, and budget status. This turns raw transaction records into a useful finance dashboard.

## Known Limitations
This is a local sandbox, not a production finance app. It has no user login, no delete or edit feature, and no advanced charts. It depends on correct Notion property names. The app also follows Notion API rate limits, so repeated rapid requests may temporarily fail.

## AI Usage Disclosure
AI was used to help plan out the initial planning phase of a finance tracker, and debugging initial codes. I reviewed and customized the implementation, Notion database schema, and demo flow myself.
