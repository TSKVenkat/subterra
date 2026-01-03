
import { GraphQLClient, gql } from 'graphql-request';

const endpoint = 'http://localhost:5000/graphql';
const client = new GraphQLClient(endpoint);

const mutation = gql`
  mutation GenerateAPIKey($userId: ID!) {
    generateAPIKey(userId: $userId) {
      key
      userId
      role
      dailyLimit
      createdAt
    }
  }
`;

async function main() {
    try {
        const data = await client.request(mutation, { userId: 'test_user_123' });
        console.log('Success:', JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Error:', error);
        if (error.response) {
            console.error('Response:', JSON.stringify(error.response, null, 2));
        }
    }
}

main();
