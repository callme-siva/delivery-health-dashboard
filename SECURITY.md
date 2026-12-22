# Security

Found a problem? Please report it privately: open the **Security** tab of this repository and choose **Report a vulnerability**. Please don't open a public issue.

## How your data and key are handled

- **CSV files** are read in your browser and never uploaded.
- **An API key** (optional) stays in the memory of one browser tab. It is not saved in storage, cookies or web addresses. It travels only in the request to this app's own server, which passes it to the provider you chose and then forgets it.
- **The server route** accepts only computed findings and the key, never work items, and limits the request size. Logs and error texts hide anything that looks like a key.
- **A strict content policy** lets the page load code and data only from its own address.
- **All sample data** is synthetic.

If you host the app for others, add rate limiting: the AI route has none.
