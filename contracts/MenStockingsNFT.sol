// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MenStockingsNFT
 * @notice 男丝袜 NFT —— 完全链上的生成艺术藏品（ERC-721）
 * @dev 每个 Token 的元数据与 SVG 图像均由链上数据确定性生成，无需 IPFS。
 *      款式、配色、纹理由 tokenId 与铸造时的区块数据共同决定。
 */
contract MenStockingsNFT {

    /*//////////////////////////////////////////////////////////////
                                ERC-721 核心
    //////////////////////////////////////////////////////////////*/

    string public name     = "Men Stockings NFT";
    string public symbol   = "MSTK";
    uint256 public totalSupply;

    mapping(uint256 => address) public ownerOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => address) public getApproved;
    mapping(address => mapping(address => bool)) public isApprovedForAll;

    /*//////////////////////////////////////////////////////////////
                              项目状态
    //////////////////////////////////////////////////////////////*/

    address public immutable deployer;
    uint256 public constant MAX_SUPPLY = 8888;
    uint256 public constant MINT_PRICE = 0.001 ether;

    /// @dev 铸造时的区块号，作为生成艺术的随机种子之一
    mapping(uint256 => uint256) public mintedAtBlock;

    /// @dev 每个 token 的链上基因（由区块哈希派生）
    mapping(uint256 => bytes32) public dna;

    /*//////////////////////////////////////////////////////////////
                                事件
    //////////////////////////////////////////////////////////////*/

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event Minted(address indexed to, uint256 indexed tokenId, bytes32 dna);

    constructor() {
        deployer = msg.sender;
    }

    /*//////////////////////////////////////////////////////////////
                                 铸造
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice 铸造一个男丝袜 NFT，基因由当前区块与调用者地址派生
     */
    function mint() external payable returns (uint256 tokenId) {
        require(msg.value >= MINT_PRICE, "MSTK: insufficient payment");
        require(totalSupply < MAX_SUPPLY, "MSTK: sold out");

        tokenId = totalSupply + 1;
        totalSupply = tokenId;

        bytes32 seed = keccak256(
            abi.encodePacked(block.number, block.timestamp, msg.sender, tokenId)
        );
        dna[tokenId] = seed;
        mintedAtBlock[tokenId] = block.number;

        ownerOf[tokenId] = msg.sender;
        balanceOf[msg.sender] += 1;

        emit Transfer(address(0), msg.sender, tokenId);
        emit Minted(msg.sender, tokenId, seed);
    }

    /// @notice 免费铸造（项目方预留，用于空投）
    function airdrop(address to, uint256 quantity) external {
        require(msg.sender == deployer, "MSTK: only deployer");
        require(totalSupply + quantity <= MAX_SUPPLY, "MSTK: exceed max supply");
        for (uint256 i = 0; i < quantity; i++) {
            uint256 tokenId = totalSupply + 1;
            totalSupply = tokenId;
            bytes32 seed = keccak256(abi.encodePacked(block.number, to, tokenId, i));
            dna[tokenId] = seed;
            mintedAtBlock[tokenId] = block.number;
            ownerOf[tokenId] = to;
            balanceOf[to] += 1;
            emit Transfer(address(0), to, tokenId);
        }
    }

    /*//////////////////////////////////////////////////////////////
                            转移与授权
    //////////////////////////////////////////////////////////////*/

    function transferFrom(address from, address to, uint256 tokenId) public {
        require(ownerOf[tokenId] == from, "MSTK: wrong owner");
        require(
            msg.sender == from ||
            getApproved[tokenId] == msg.sender ||
            isApprovedForAll[from][msg.sender],
            "MSTK: not authorized"
        );
        require(to != address(0), "MSTK: transfer to zero");

        delete getApproved[tokenId];
        balanceOf[from] -= 1;
        balanceOf[to] += 1;
        ownerOf[tokenId] = to;
        emit Transfer(from, to, tokenId);
    }

    function approve(address to, uint256 tokenId) external {
        require(ownerOf[tokenId] == msg.sender, "MSTK: not owner");
        getApproved[tokenId] = to;
        emit Approval(msg.sender, to, tokenId);
    }

    function setApprovalForAll(address operator, bool approved) external {
        isApprovedForAll[msg.sender][operator] = approved;
    }

    /*//////////////////////////////////////////////////////////////
                             元数据 / 生成艺术
    //////////////////////////////////////////////////////////////*/

    /// @notice 链上 SVG 生成艺术：基因决定配色、条纹、徽标与编号
    function tokenURI(uint256 tokenId) external view returns (string memory) {
        require(ownerOf[tokenId] != address(0), "MSTK: nonexistent token");
        bytes32 g = dna[tokenId];

        uint8 style   = uint8(uint256(g >> 8) & 0x0F) % 6;   // 6 种款式
        uint8 pattern = uint8(uint256(g >> 16) & 0x07);      // 8 种纹理
        uint8 glow    = uint8(uint256(g >> 24) & 0x0F);      // 光效强度

        string memory svg = _buildSVG(tokenId, style, pattern, glow);
        return string(
            abi.encodePacked(
                "data:application/json;base64,",
                _base64(
                    abi.encodePacked(
                        '{"name":"Men Stockings #', _uint2str(tokenId),
                        '","description":"Fully on-chain generative art of men stockings. DNA derived from block data.",',
                        '"attributes":[',
                        '{"trait_type":"Style","value":"', _styleName(style), '"},',
                        '{"trait_type":"Pattern","value":"', _uint2str(pattern), '"},',
                        '{"trait_type":"Glow","value":"', _uint2str(glow), '"},',
                        '{"trait_type":"Mint Block","value":"', _uint2str(mintedAtBlock[tokenId]), '"},',
                        '{"trait_type":"DNA","value":"0x', _bytes32ToHex(g), '"}],',
                        '"image":"data:image/svg+xml;base64,', _base64(bytes(svg)), '"}'
                    )
                )
            )
        );
    }

    function _styleName(uint8 s) internal pure returns (string memory) {
        if (s == 0) return "Midnight Black";
        if (s == 1) return "Carbon Gray";
        if (s == 2) return "Navy Blue";
        if (s == 3) return "Wine Red";
        if (s == 4) return "Neon Cyan";
        return "Stealth Camo";
    }

    function _buildSVG(uint256 tokenId, uint8 style, uint8 pattern, uint8 glow)
        internal pure returns (string memory)
    {
        string[6] memory base = [
            "#0b0f1a", "#2b2f36", "#12213f", "#4a1420", "#062a33", "#1d2a22"
        ];
        string[6] memory accent = [
            "#00D4FF", "#9aa5b1", "#4d8dff", "#ff4d6d", "#00D4FF", "#7dd87d"
        ];
        string memory bg = base[style];
        string memory ac = accent[style];

        string memory stripes = "";
        for (uint256 i = 0; i < pattern; i++) {
            stripes = string(abi.encodePacked(
                stripes,
                '<rect x="', _uint2str(120 + i * 14), '" y="40" width="3" height="320" fill="', ac, '" opacity="0.35"/>'
            ));
        }

        return string(abi.encodePacked(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">',
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
            '<stop offset="0" stop-color="', bg, '"/><stop offset="1" stop-color="#05070d"/>',
            '</linearGradient>',
            '<filter id="b"><feGaussianBlur stdDeviation="', _uint2str(glow / 2 + 2), '"/></filter></defs>',
            '<rect width="400" height="500" fill="url(#g)"/>',
            stripes,
            // 丝袜主体（左右两条腿，抽象几何）
            '<path d="M150 40 Q140 200 160 360 L170 470 L200 470 L200 360 Q210 200 200 40 Z" fill="', ac, '" opacity="0.9"/>',
            '<path d="M210 40 Q200 200 220 360 L230 470 L260 470 L250 360 Q260 200 250 40 Z" fill="', ac, '" opacity="0.7"/>',
            '<ellipse cx="200" cy="360" rx="70" ry="20" fill="', ac, '" opacity="0.25" filter="url(#b)"/>',
            '<text x="200" y="495" font-family="monospace" font-size="16" fill="#ffffff" text-anchor="middle">MSTK #',
            _uint2str(tokenId), '</text>',
            '</svg>'
        ));
    }

    /*//////////////////////////////////////////////////////////////
                                工具函数
    //////////////////////////////////////////////////////////////*/

    function _uint2str(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 tmp = v;
        uint256 len;
        while (tmp != 0) { len++; tmp /= 10; }
        bytes memory buf = new bytes(len);
        while (v != 0) {
            buf[--len] = bytes1(uint8(48 + v % 10));
            v /= 10;
        }
        return string(buf);
    }

    function _bytes32ToHex(bytes32 b) internal pure returns (string memory) {
        bytes memory hexchars = "0123456789abcdef";
        bytes memory out = new bytes(64);
        for (uint256 i = 0; i < 32; i++) {
            uint8 v = uint8(b[i]);
            out[i * 2] = hexchars[v >> 4];
            out[i * 2 + 1] = hexchars[v & 0x0F];
        }
        return string(out);
    }

    function _base64(bytes memory data) internal pure returns (string memory) {
        bytes memory table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        uint256 len = data.length;
        uint256 encLen = 4 * ((len + 2) / 3);
        bytes memory out = new bytes(encLen);
        uint256 j = 0;
        for (uint256 i = 0; i < len; i += 3) {
            uint256 n = uint256(uint8(data[i])) << 16;
            if (i + 1 < len) n |= uint256(uint8(data[i + 1])) << 8;
            if (i + 2 < len) n |= uint256(uint8(data[i + 2]));
            out[j++] = table[(n >> 18) & 63];
            out[j++] = table[(n >> 12) & 63];
            out[j++] = (i + 1 < len) ? table[(n >> 6) & 63] : '=';
            out[j++] = (i + 2 < len) ? table[n & 63] : '=';
        }
        return string(out);
    }

    /// @notice 项目方提取铸造收入
    function withdraw() external {
        require(msg.sender == deployer, "MSTK: only deployer");
        payable(deployer).transfer(address(this).balance);
    }
}
